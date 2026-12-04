package com.abdelkhalek.storehub.order.order.service;

import com.abdelkhalek.storehub.order.order.OrderEventPublisher;
import com.abdelkhalek.storehub.order.order.dto.admin.*;
import com.abdelkhalek.storehub.order.order.models.Order;
import com.abdelkhalek.storehub.order.order.models.OrderStatus;
import com.abdelkhalek.storehub.order.order.spi.OrderRepository;
import com.abdelkhalek.storehub.order.store.service.StoreOwnerService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminOrderService {

    private final OrderRepository orderRepository;
    private final OrderStatusService orderStatusService;
    private final OrderService orderService;
    private final StoreOwnerService storeOwnerService;
    private final OrderEventPublisher orderEventPublisher;

    public Mono<AdminOrderPage> list(OrderFilter filter, Pageable pageable) {
        return storeOwnerService.currentStoreId().flatMap(storeId -> Mono.zip(
                        orderRepository.search(storeId, filter, pageable)
                                .map(AdminOrderSummary::from).collectList(),
                        orderRepository.countSearch(storeId, filter))
                .map(t -> new AdminOrderPage(t.getT1(), t.getT2(),
                        pageable.getPageNumber(), pageable.getPageSize())));
    }

    public Mono<AdminOrderDetail> get(UUID orderId) {
        return storeOwnerService.currentStoreId()
                .flatMap(storeId -> load(orderId, storeId))
                .map(AdminOrderDetail::from);
    }

    public Mono<AdminOrderDetail> perform(UUID orderId, AdminOrderAction action) {
        return storeOwnerService.currentStoreId()
                .flatMap(storeId -> load(orderId, storeId))
                .flatMap(order -> {
                    if (!AdminOrderAction.availableFor(order.getStatus()).contains(action)) {
                        return Mono.error(new ResponseStatusException(HttpStatus.CONFLICT,
                                "The order's status has changed, so that action is no longer available"));
                    }
                    return switch (action) {
                        case SHIP -> orderStatusService.updateStatus(order, OrderStatus.SHIPPED)
                                .flatMap((orderEventPublisher::orderShipped))
                                .thenReturn(order);
                        case DELIVER -> orderStatusService.updateStatus(order, OrderStatus.DELIVERED);
                        case CANCEL -> orderService.cancelOrder(orderId)
                                .thenReturn(order);
                    };
                })
                .map(AdminOrderDetail::from);
    }

    private Mono<Order> load(UUID orderId, UUID storeId) {
        return orderRepository.findByIdAndStoreId(orderId, storeId);
    }
}