package com.abdelkhalek.storehub.order.order.dto.admin;
import com.abdelkhalek.storehub.order.order.models.OrderStatus;

import java.util.List;

public enum AdminOrderAction {
    SHIP, DELIVER, CANCEL;

    public static List<AdminOrderAction> availableFor(OrderStatus status) {
        if (status == null) return List.of();
        return switch (status) {
            case PAYMENT_AUTHORIZED -> List.of(CANCEL,SHIP);
            case PAYMENT_CAPTURED -> List.of(SHIP);
            case SHIPPED -> List.of(DELIVER);
            default -> List.of();
        };
    }
}