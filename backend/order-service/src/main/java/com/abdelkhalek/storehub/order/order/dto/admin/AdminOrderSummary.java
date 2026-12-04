package com.abdelkhalek.storehub.order.order.dto.admin;

import com.abdelkhalek.storehub.order.order.models.Order;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record AdminOrderSummary(UUID id, LocalDateTime createdAt, String email, boolean guest,
                                String status, BigDecimal finalTotal,
                                List<AdminOrderAction> actions) {
    public static AdminOrderSummary from(Order o) {
        return new AdminOrderSummary(o.getId(), o.getCreatedAt(), o.getEmail(),
                o.getGuestId() != null,
                o.getStatus() == null ? null : o.getStatus().name(),
                o.getFinalTotal(), AdminOrderAction.availableFor(o.getStatus()));
    }
}