package com.abdelkhalek.storehub.payment.dto.admin;
import com.abdelkhalek.storehub.payment.dto.admin.AdminAuditEntry;
import com.abdelkhalek.storehub.payment.dto.admin.AdminPaymentAction;
import com.abdelkhalek.storehub.payment.entity.PaymentAuditEntity;
import com.abdelkhalek.storehub.payment.entity.PaymentEntity;
import com.abdelkhalek.storehub.payment.enums.PaymentStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record AdminPaymentDetail(UUID id, UUID orderId, BigDecimal amount, PaymentStatus status,
                                 LocalDateTime createdAt, LocalDateTime updatedAt,
                                 String paymentOrderId, String authorizationId, String captureId,
                                 String refundId, List<AdminPaymentAction> actions,
                                 List<AdminAuditEntry> audit) {
    public static AdminPaymentDetail from(PaymentEntity p, List<PaymentAuditEntity> audit) {
        return new AdminPaymentDetail(p.getId(), p.getOrderId(), p.getAmount(), p.getStatus(),
                p.getCreatedAt(), p.getUpdatedAt(), p.getPaymentOrderId(), p.getAuthorizationId(),
                p.getCaptureId(), p.getRefundId(), AdminPaymentAction.availableFor(p.getStatus()),
                audit.stream().map(AdminAuditEntry::from).toList());
    }
}