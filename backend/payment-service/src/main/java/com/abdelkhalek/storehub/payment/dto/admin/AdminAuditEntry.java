package com.abdelkhalek.storehub.payment.dto.admin;

import com.abdelkhalek.storehub.payment.entity.PaymentAuditEntity;
import com.abdelkhalek.storehub.payment.enums.PaymentStatus;

import java.time.LocalDateTime;

public record AdminAuditEntry(PaymentStatus oldStatus, PaymentStatus newStatus, String reason,
                              String createdBy, LocalDateTime timestamp) {
    public static AdminAuditEntry from(PaymentAuditEntity a) {
        return new AdminAuditEntry(a.getOldStatus(), a.getNewStatus(), a.getReason(),
                a.getCreatedBy(), a.getTimestamp());
    }
}