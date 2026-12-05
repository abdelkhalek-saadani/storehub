package com.abdelkhalek.storehub.payment.controller;


import com.abdelkhalek.storehub.payment.dto.admin.AdminPaymentAction;
import com.abdelkhalek.storehub.payment.dto.admin.AdminPaymentDetail;
import com.abdelkhalek.storehub.payment.dto.admin.AdminPaymentPage;
import com.abdelkhalek.storehub.payment.enums.PaymentStatus;
import com.abdelkhalek.storehub.payment.service.AdminPaymentService;
import com.abdelkhalek.storehub.payment.service.OwnerStoreResolver;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/payments")
@RequiredArgsConstructor
@Tag(name = "Payments admin", description = "Payment tracking, capture and refund for the store owner")
@SecurityRequirement(name = "bearerAuth")
public class AdminPaymentController {

    private static final Set<String> SORTABLE = Set.of("createdAt", "amount");
    private static final int MAX_PAGE_SIZE = 100;

    private final AdminPaymentService adminPaymentService;
    private final OwnerStoreResolver storeResolver;

    @Operation(summary = "List the store's payments (paged, filtered, sorted)")
    @GetMapping
    AdminPaymentPage list(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) PaymentStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String q, // payment id, order id or exact PayPal reference
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {

        if (!SORTABLE.contains(sortBy)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot sort by " + sortBy);
        }
        Sort.Direction dir = "asc".equalsIgnoreCase(sortDir) ? Sort.Direction.ASC : Sort.Direction.DESC;
        Sort sort = Sort.by(dir, sortBy).and(Sort.by(Sort.Direction.DESC, "id")); // stable paging
        PageRequest pageable = PageRequest.of(Math.max(page, 0),
                Math.min(Math.max(size, 1), MAX_PAGE_SIZE), sort);

        return adminPaymentService.list(storeResolver.currentStore(jwt).storeId(), status,
                from == null ? null : from.atStartOfDay(),
                to == null ? null : to.plusDays(1).atStartOfDay(), // "to" is an inclusive day
                q, pageable);
    }

    @Operation(summary = "Get one payment with its status history")
    @GetMapping("{id}")
    AdminPaymentDetail get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return adminPaymentService.get(storeResolver.currentStore(jwt).storeId(), id);
    }

    @Operation(summary = "Capture an authorized payment")
    @PostMapping("{id}/capture")
    AdminPaymentDetail capture(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {

        return adminPaymentService.perform(
                storeResolver.currentStore(jwt).storeId(),
                storeResolver.currentStore(jwt).ownerId(),
                id, AdminPaymentAction.CAPTURE);
    }

    @Operation(summary = "Refund a captured payment in full")
    @PostMapping("{id}/refund")
    AdminPaymentDetail refund(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return adminPaymentService.perform(storeResolver.currentStore(jwt).storeId(),
                storeResolver.currentStore(jwt).ownerId(),
                id, AdminPaymentAction.REFUND);
    }

    @Operation(summary = "Cancel an authorized payment, on customer request")
    @PostMapping("{id}/void")
    AdminPaymentDetail cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return adminPaymentService.perform(storeResolver.currentStore(jwt).storeId(),
                storeResolver.currentStore(jwt).ownerId(), id, AdminPaymentAction.VOID);
    }
}