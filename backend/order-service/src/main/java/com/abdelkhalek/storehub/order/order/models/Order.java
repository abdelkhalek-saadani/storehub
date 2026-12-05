package com.abdelkhalek.storehub.order.order.models;

import com.abdelkhalek.storehub.order.order.dto.AddressDto;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Data
@Builder
public class Order {

    UUID id;
    UUID userId;
    UUID guestId;
    String email;
    UUID storeId;
    BigDecimal originalTotal;
    BigDecimal finalTotal;  // sum of items * qty with discounts applied, plus the delivery fee
    BigDecimal totalDiscount;
    List<OrderItem> items;

    @Builder.Default
    LocalDateTime createdAt = LocalDateTime.now();
    LocalDateTime updatedAt;

    AddressDto deliveryAddress;
    String billingAddress;

    UUID slotId;

    @Builder.Default
    BigDecimal deliveryFee = BigDecimal.TEN;

    UUID slotRetainId;
    List<UUID> inventoryRetainIds;

    OrderStatus status;

    UUID paymentId;
    String paymentOrderId;

    String paymentApprovalLink;

    UUID idempotencyKey;
}
