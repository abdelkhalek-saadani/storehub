package com.abdelkhalek.storehub.payment.dto.admin;

import com.abdelkhalek.storehub.payment.enums.PaymentStatus;

import java.util.List;

public enum AdminPaymentAction {
    VOID, CAPTURE, REFUND;

    public static List<AdminPaymentAction> availableFor(PaymentStatus status) {
        if (status == null) return List.of();
        return switch (status) {
            case AUTHORIZED -> List.of(VOID, CAPTURE);
            case CAPTURED -> List.of(REFUND);
            default -> List.of();
        };
    }
}