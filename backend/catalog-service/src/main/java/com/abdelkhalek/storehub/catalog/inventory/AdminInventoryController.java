package com.abdelkhalek.storehub.catalog.inventory;

import com.abdelkhalek.storehub.catalog.inventory.dto.*;
import com.abdelkhalek.storehub.catalog.inventory.dto.StockReservationResponse;
import com.abdelkhalek.storehub.catalog.inventory.entity.StockMovement;
import com.abdelkhalek.storehub.catalog.inventory.enums.MovementType;
import com.abdelkhalek.storehub.catalog.inventory.enums.ReservationStatus;
import com.abdelkhalek.storehub.catalog.inventory.mapper.StockMapper;
import com.abdelkhalek.storehub.catalog.inventory.service.StockService;
import com.abdelkhalek.storehub.catalog.store.service.StoreService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("api/admin/inventory")
@RequiredArgsConstructor
@Tag(name = "Inventory admin", description = "Append-only stock movement ledger")
public class AdminInventoryController {

    private static final Set<String> SORTABLE = Set.of("createdAt", "quantityDelta", "type");
    private static final int MAX_PAGE_SIZE = 100;
    private static final Set<String> RESERVATION_SORTABLE =
            Set.of("createdAt", "expiresAt", "quantity", "status");

    private final StockService stockService;
    private final StoreService storeService;
    private final StockMapper stockMapper;


    @Operation(summary = "Update a product's reorder level (the only editable stock field)")
    @PatchMapping("stock/{productId}")
    StockResponse updateReorderLevel(@AuthenticationPrincipal Jwt jwt,
                                     @PathVariable UUID productId,
                                     @RequestBody @Valid UpdateReorderLevelRequest req) {
        Integer level = req.reorderLevel();

        return StockResponse.from(stockService.updateReorderLevel(currentStoreId(jwt.getSubject()), productId,
                level));
    }

    @Operation(summary = "List the store's stock levels (read-only; changes go through movements)")
    @GetMapping("stock")
    List<StockResponse> listStock(@AuthenticationPrincipal Jwt jwt) {
        return stockService.listStock(currentStoreId(jwt.getSubject())).stream()
                .map(StockResponse::from)
                .toList();
    }

    @Operation(summary = "List stock movements (paged, filtered, sorted)")
    @GetMapping("movements")
    PagedResult<StockMovementResponse> list(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) MovementType type,
            @RequestParam(required = false) Instant from,   // inclusive, ISO-8601 instant
            @RequestParam(required = false) Instant to,     // exclusive
            @RequestParam(required = false) String q,       // searches the note
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {

        if (!SORTABLE.contains(sortBy)) bad("Cannot sort by " + sortBy);
        PageRequest pageable = buildPage(sortDir, sortBy, page, size);


        Page<StockMovementResponse> result = stockService
                .searchMovements(currentStoreId(jwt.getSubject()), productId, type, from, to, q, pageable)
                .map(StockMovementResponse::from);
        return new PagedResult<>(result.getContent(), result.getTotalElements(),
                result.getNumber(), result.getSize());
    }

    @Operation(summary = "Add a ledger entry (new batch or adjustment)")
    @PostMapping("movements")
    ResponseEntity<StockMovementResponse> add(@AuthenticationPrincipal Jwt jwt,
                                              @RequestBody @Valid AddMovementRequest req) {
        validate(req);
        StockMovement saved = stockService.addMovement(currentStoreId(jwt.getSubject()), req);
        return ResponseEntity.status(HttpStatus.CREATED).body(StockMovementResponse.from(saved));
    }

    private void validate(AddMovementRequest req) {
        int delta = req.quantityDelta();
        switch (req.type()) {
            case NEW_BATCH -> {
                if (delta <= 0) bad("A new batch must have a positive quantity");
            }
            case ADJUSTMENT -> {
                if (delta == 0) bad("An adjustment cannot be zero");
                if (req.note() == null || req.note().isBlank()) bad("A note is required for adjustments");
            }
            default -> bad("Only NEW_BATCH and ADJUSTMENT can be created manually");
        }
        if (req.expiryDate() != null && req.type() != MovementType.NEW_BATCH) {
            bad("Expiry date only applies to a new batch");
        }
    }

    private static void bad(String message) {
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private UUID currentStoreId(String keycloakId) {
        return storeService.getStoreId(keycloakId);
    }


    @Operation(summary = "List stock reservations (paged, filtered, sorted)")
    @GetMapping("reservations")
    PagedResult<StockReservationResponse> listReservations(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) UUID orderId,
            @RequestParam(required = false) ReservationStatus status,
            @RequestParam(defaultValue = "false") boolean overdue, // ACTIVE and past expiresAt
            @RequestParam(required = false) Instant from,          // createdAt, inclusive
            @RequestParam(required = false) Instant to,            // createdAt, exclusive
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {

        PageRequest pageable = buildPage(sortDir, sortBy, page, size);

        Page<StockReservationResponse> result = stockService
                .searchReservations(currentStoreId(jwt.getSubject()), productId, orderId, status, overdue, from, to, pageable)
                .map(stockMapper::toResponse);
        return new PagedResult<>(result.getContent(), result.getTotalElements(),
                result.getNumber(), result.getSize());
    }

    private PageRequest buildPage(String sortDir, String sortBy, int page, int size) {
        Sort.Direction dir = "asc".equalsIgnoreCase(sortDir) ? Sort.Direction.ASC : Sort.Direction.DESC;
        // "id" is a tie-breaker so pages stay stable when createdAt values are equal
        Sort sort = Sort.by(dir, sortBy).and(Sort.by(Sort.Direction.DESC, "id"));
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE), sort);
        return pageable;
    }

    @Operation(summary = "Release an expired, unresolved hold and return its units to available stock")
    @PostMapping("reservations/{id}/release")
    StockReservationResponse releaseReservation(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return stockMapper.toResponse(stockService.releaseReservation(currentStoreId(jwt.getSubject()), id));
    }
}