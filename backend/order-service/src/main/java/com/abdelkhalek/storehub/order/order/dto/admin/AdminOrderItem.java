package com.abdelkhalek.storehub.order.order.dto.admin;

import com.abdelkhalek.storehub.order.order.models.OrderItem;

import java.math.BigDecimal;
import java.util.UUID;

public record AdminOrderItem(UUID productId, String productName, int quantity,
                             BigDecimal unitPrice, BigDecimal originalLineTotal,
                             BigDecimal discountAmount, String appliedOfferLabel, BigDecimal finalLineTotal) {
    public static AdminOrderItem from(OrderItem i) {
        return new AdminOrderItem(i.getProductId(), i.getProductName(), i.getQuantity(),
                i.getUnitPrice(), i.getOriginalLineTotal(), i.getDiscountAmount(),
                i.getAppliedOffer() != null ? i.getAppliedOffer().getLabel() : null,
                i.getFinalLineTotal());
    }
}