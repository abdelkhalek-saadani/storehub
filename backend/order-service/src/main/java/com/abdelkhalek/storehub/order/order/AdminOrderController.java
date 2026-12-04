package com.abdelkhalek.storehub.order.order;

import com.abdelkhalek.storehub.order.order.dto.admin.AdminOrderAction;
import com.abdelkhalek.storehub.order.order.dto.admin.AdminOrderDetail;
import com.abdelkhalek.storehub.order.order.dto.admin.AdminOrderPage;
import com.abdelkhalek.storehub.order.order.dto.admin.OrderFilter;
import com.abdelkhalek.storehub.order.order.models.OrderStatus;
import com.abdelkhalek.storehub.order.order.service.AdminOrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;

import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("api/admin/orders")
@RequiredArgsConstructor
@Tag(name = "Orders admin", description = "Order tracking and fulfillment for the store owner")
@SecurityRequirement(name = "bearerAuth")
public class AdminOrderController {

    private static final Set<String> SORTABLE = Set.of("createdAt", "finalTotal");
    private static final int MAX_PAGE_SIZE = 100;

    private final AdminOrderService adminOrderService;

    @Operation(summary = "List the store's orders (paged, filtered, sorted)")
    @GetMapping
    Mono<AdminOrderPage> list(
            @RequestParam(required = false) OrderStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String q, // order id, or part of the customer email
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

        return adminOrderService.list(OrderFilter.of(status, from, to, q), pageable);
    }

    @Operation(summary = "Get one order with its items")
    @GetMapping("{orderId}")
    Mono<AdminOrderDetail> get(@PathVariable UUID orderId) {
        return adminOrderService.get(orderId);
    }

    @Operation(summary = "Mark a paid order as shipped")
    @PostMapping("{orderId}/ship")
    Mono<AdminOrderDetail> ship(@PathVariable UUID orderId) {
        return adminOrderService.perform(orderId, AdminOrderAction.SHIP);
    }

    @Operation(summary = "Mark a shipped order as delivered")
    @PostMapping("{orderId}/deliver")
    Mono<AdminOrderDetail> deliver(@PathVariable UUID orderId) {
        return adminOrderService.perform(orderId, AdminOrderAction.DELIVER);
    }

    @Operation(summary = "Cancel an order whose payment is only authorized (voids the payment)")
    @PostMapping("{orderId}/cancel")
    Mono<AdminOrderDetail> cancel(@PathVariable UUID orderId) {
        return adminOrderService.perform(orderId, AdminOrderAction.CANCEL);
    }
}