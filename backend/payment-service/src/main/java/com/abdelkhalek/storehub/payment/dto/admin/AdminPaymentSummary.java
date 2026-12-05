package com.abdelkhalek.storehub.payment.dto.admin;


import com.abdelkhalek.storehub.payment.entity.PaymentEntity;
import com.abdelkhalek.storehub.payment.enums.PaymentStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record AdminPaymentSummary(UUID id, UUID orderId, BigDecimal amount, PaymentStatus status,
                                  LocalDateTime createdAt, LocalDateTime updatedAt,
                                  List<AdminPaymentAction> actions) {
    public static AdminPaymentSummary from(PaymentEntity p) {
        return new AdminPaymentSummary(p.getId(), p.getOrderId(), p.getAmount(), p.getStatus(),
                p.getCreatedAt(), p.getUpdatedAt(), AdminPaymentAction.availableFor(p.getStatus()));
    }
}