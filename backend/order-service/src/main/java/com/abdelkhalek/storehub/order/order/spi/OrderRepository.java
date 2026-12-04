package com.abdelkhalek.storehub.order.order.spi;

import com.abdelkhalek.storehub.order.order.dto.admin.OrderFilter;
import com.abdelkhalek.storehub.order.order.models.Order;
import org.springframework.data.domain.Pageable;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.UUID;

public interface OrderRepository {

    Mono<Order> save(Order order);
    Mono<Order> findById(UUID orderId);
    Mono<Order> findByIdAndStoreId(UUID orderId, UUID storeId);
    Mono<Order> findByIdempotencyKey(UUID idempotencyKey);
    Mono<Order> findByPaymentOrderId(String paymentOrderId);

    Flux<Order> findAll();
    Mono<Void> deleteAll();

    Mono<Long> count();

    Mono<Order> findByIdAndEmail(UUID orderId, String email);

    Flux<Order> search(UUID storeId, OrderFilter filter, Pageable pageable);

    Mono<Long> countSearch(UUID storeId, OrderFilter filter);


}
