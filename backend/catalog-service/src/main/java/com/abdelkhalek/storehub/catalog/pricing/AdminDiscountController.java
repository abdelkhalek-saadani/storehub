package com.abdelkhalek.storehub.catalog.pricing;

import com.abdelkhalek.storehub.catalog.pricing.domain.models.discountrule.*;
import com.abdelkhalek.storehub.catalog.pricing.dto.DiscountRequest;
import com.abdelkhalek.storehub.catalog.pricing.dto.DiscountResponse;
import com.abdelkhalek.storehub.catalog.pricing.service.DiscountService;
import com.abdelkhalek.storehub.catalog.store.service.StoreService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("api/admin/discounts")
@RequiredArgsConstructor
@Tag(name = "Discounts admin", description = "Manage the store's discounts")
public class AdminDiscountController {


    private final DiscountService discountService;
    private final StoreService storeService;

    @Operation(summary = "List the store's discounts")
    @GetMapping
    List<DiscountResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return discountService.list(currentStoreId(jwt.getSubject()));
    }

    @Operation(summary = "Create a discount")
    @PostMapping
    ResponseEntity<DiscountResponse> create(@AuthenticationPrincipal Jwt jwt,
                                            @RequestBody DiscountRequest req) {

        DiscountResponse created = discountService.create(
                currentStoreId(jwt.getSubject()),req.name(), req.rule(), req.startsAt(),
                req.endsAt(),
                req.productIds());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @Operation(summary = "Update a scheduled or active discount")
    @PutMapping("{id}")
    DiscountResponse update(@AuthenticationPrincipal Jwt jwt,
                            @PathVariable UUID id,
                            @RequestBody DiscountRequest req) {

        return discountService.update(
                currentStoreId(jwt.getSubject()), id,req.name(), req.rule(), req.startsAt(),
                req.endsAt(),
                req.productIds());
    }

    @Operation(summary = "Delete a scheduled or active discount")
    @DeleteMapping("{id}")
    ResponseEntity<Void> delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        discountService.delete(currentStoreId(jwt.getSubject()), id);
        return ResponseEntity.noContent().build();
    }


    private UUID currentStoreId(String keycloakId) {
        return storeService.getStoreId(keycloakId);
    }
}