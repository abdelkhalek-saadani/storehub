package com.abdelkhalek.storehub.payment.service;


import com.abdelkhalek.storehub.payment.dto.*;
import com.abdelkhalek.storehub.payment.dto.admin.AdminPaymentAction;
import com.abdelkhalek.storehub.payment.dto.admin.AdminPaymentDetail;
import com.abdelkhalek.storehub.payment.dto.admin.AdminPaymentPage;
import com.abdelkhalek.storehub.payment.dto.admin.AdminPaymentSummary;
import com.abdelkhalek.storehub.payment.entity.PaymentEntity;
import com.abdelkhalek.storehub.payment.enums.PaymentStatus;
import com.abdelkhalek.storehub.payment.exception.PaymentNotFoundException;
import com.abdelkhalek.storehub.payment.exception.PaymentServiceException;
import com.abdelkhalek.storehub.payment.repository.PaymentAuditRepository;
import com.abdelkhalek.storehub.payment.repository.PaymentRepository;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminPaymentService {

    private final PaymentRepository paymentRepository;
    private final PaymentAuditRepository paymentAuditRepository;
    private final PaymentService paymentService;

    @Transactional(readOnly = true)
    public AdminPaymentPage list(UUID storeId, PaymentStatus status, LocalDateTime from,
                                 LocalDateTime to, String q, Pageable pageable) {
        Specification<PaymentEntity> spec = (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            p.add(cb.equal(root.get("storeId"), storeId));
            if (status != null) p.add(cb.equal(root.get("status"), status));
            if (from != null) p.add(cb.greaterThanOrEqualTo(root.get("createdAt"), from));
            if (to != null) p.add(cb.lessThan(root.get("createdAt"), to));
            if (q != null && !q.isBlank()) {
                String pattern = "%" + escapeLike(q.trim().toLowerCase()) + "%";
                p.add(cb.or(
                        contains(cb, root.get("id"), pattern),
                        contains(cb, root.get("orderId"), pattern),
                        contains(cb, root.get("paymentOrderId"), pattern),
                        contains(cb, root.get("authorizationId"), pattern),
                        contains(cb, root.get("captureId"), pattern),
                        contains(cb, root.get("refundId"), pattern)));
            }

            return cb.and(p.toArray(Predicate[]::new));
        };
        Page<PaymentEntity> page = paymentRepository.findAll(spec, pageable);
        return new AdminPaymentPage(page.getContent().stream().map(AdminPaymentSummary::from).toList(),
                page.getTotalElements(), page.getNumber(), page.getSize());
    }

    @Transactional(readOnly = true)
    public AdminPaymentDetail get(UUID storeId, UUID id) {
        PaymentEntity payment = load(storeId, id);
        return AdminPaymentDetail.from(payment,
                paymentAuditRepository.findByPaymentIdOrderByTimestampAsc(id));
    }

    public AdminPaymentDetail perform(UUID storeId,UUID ownerId, UUID id, AdminPaymentAction action) {
        PaymentEntity payment = load(storeId, id);
        if (!AdminPaymentAction.availableFor(payment.getStatus()).contains(action)) {
            throw new PaymentServiceException("The payment's status has changed, so that action is no longer available");
        }
        switch (action) {
            case CAPTURE -> paymentService.captureAuthorization(payment.getAuthorizationId(), ownerId.toString());
            case REFUND -> paymentService.refundCapture(payment.getCaptureId(), ownerId.toString());
            case VOID -> paymentService.voidAuthorization(payment.getAuthorizationId(), ownerId.toString());
        }
        return get(storeId, id);
    }

    /** Payments of other stores look exactly like missing ones. */
    private PaymentEntity load(UUID storeId, UUID id) {
        return paymentRepository.findByIdAndStoreId(id, storeId)
                .orElseThrow(() -> new PaymentNotFoundException("Payment not found"));
    }

    /** Case-insensitive "contains". Converts to text so it also works on UUID columns. */
    private static Predicate contains(CriteriaBuilder cb, Expression<?> field, String pattern) {
        Expression<String> text = cb.function("text", String.class, field);
        return cb.like(cb.lower(text), pattern, '\\');
    }

    private static String escapeLike(String s) {
        return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}