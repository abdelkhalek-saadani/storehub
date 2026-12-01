package com.abdelkhalek.storehub.catalog.slot.controller;

import com.abdelkhalek.storehub.catalog.inventory.dto.PagedResult;
import com.abdelkhalek.storehub.catalog.slot.SlotMapper;
import com.abdelkhalek.storehub.catalog.slot.dto.*;
import com.abdelkhalek.storehub.catalog.slot.entity.DeliverySlot;
import com.abdelkhalek.storehub.catalog.slot.entity.SlotReservation;
import com.abdelkhalek.storehub.catalog.slot.service.SlotAdminService;
import com.abdelkhalek.storehub.catalog.store.service.StoreService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@Tag(name = "Slots admin", description = "Delivery slots and reservations for the store owner")
@SecurityRequirement(name = "bearerAuth")
public class AdminSlotController {

    private static final int MAX_RANGE_DAYS = 62;
    private static final int MAX_CAPACITY = 10_000;
    private static final int MAX_PAGE_SIZE = 100;
    private static final Set<String> RESERVATION_SORTABLE = Set.of("reservedAt", "expiresAt", "status");

    private final SlotAdminService slotAdminService;
    private final StoreService storeService;
    private final SlotMapper slotMapper;

    @Operation(summary = "List the store's slots in a date range (default: today + 7 days)")
    @GetMapping("slots")
    List<SlotResponse> listSlots(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) @DateTimeFormat(iso =
                    DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate start = from != null ? from : LocalDate.now();
        LocalDate end = to != null ? to : start.plusDays(7);
        if (end.isBefore(start)) throw bad("'to' must not be before 'from'");
        if (ChronoUnit.DAYS.between(start, end) > MAX_RANGE_DAYS) {
            throw bad("Choose a range of up to " + MAX_RANGE_DAYS + " days");
        }
        return slotAdminService.listSlots(storeId(jwt), start, end).stream()
                .map(slotMapper::toResponse).toList();
    }

    @Operation(summary = "Change a slot's capacity and/or status (marks it as manually edited)")
    @PatchMapping("slots/{slotId}")
    SlotResponse override(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID slotId,
                          @RequestBody SlotOverrideRequest req) {
        if (req.maxCapacity() == null && req.status() == null) throw bad("Nothing to change");
        if (req.status() == DeliverySlot.Status.FULL) {
            throw bad("FULL is set automatically when a slot reaches its capacity");
        }
        return slotMapper.toResponse(
                slotAdminService.override(storeId(jwt), slotId, req.maxCapacity(), req.status()));
    }

    @Operation(summary = "List slot reservations (paged, filtered, sorted)")
    @GetMapping("slot-reservations")
    PagedResult<SlotReservationResponse> listReservations(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) SlotReservation.Status status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "reservedAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {

        if (!RESERVATION_SORTABLE.contains(sortBy)) throw bad("Cannot sort by " + sortBy);
        Sort.Direction dir = "asc".equalsIgnoreCase(sortDir) ? Sort.Direction.ASC : Sort.Direction.DESC;
        Sort sort = Sort.by(dir, sortBy).and(Sort.by(Sort.Direction.DESC, "id")); // stable paging
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE), sort);

        Page<SlotReservation> result =
                slotAdminService.searchReservations(storeId(jwt), status, from, to, pageable);
        Map<UUID, DeliverySlot> slots = slotAdminService.slotsById(
                result.getContent().stream().map(SlotReservation::getSlotId).toList());

        return new PagedResult<>(
                result.getContent().stream()
                        .map(r -> slotMapper.toResponse(r, slots.get(r.getSlotId()))).toList(),
                result.getTotalElements(), result.getNumber(), result.getSize());
    }

    private UUID storeId(Jwt jwt) {
        return storeService.getStoreId(jwt.getSubject());
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}