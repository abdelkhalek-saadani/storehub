package com.abdelkhalek.storehub.order.order.dto.admin;

import com.abdelkhalek.storehub.order.order.dto.AddressDto;
import com.abdelkhalek.storehub.order.order.models.Order;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record AdminOrderDetail(UUID id, LocalDateTime createdAt, LocalDateTime updatedAt,
                               String email, boolean guest, String status,
                               BigDecimal originalTotal, BigDecimal totalDiscount,
                               BigDecimal deliveryFee, BigDecimal finalTotal,
                               AddressDto deliveryAddress, String billingAddress, UUID slotId,
                               String paymentOrderId, // The id of PayPal generated order
                               UUID paymentId, // The id of generated payment record in payment-svc
                               List<AdminOrderItem> items,
                               List<AdminOrderAction> actions) {
    public static AdminOrderDetail from(Order o) {
        List<AdminOrderItem> items = o.getItems() == null ? List.of()
                : o.getItems().stream().map(AdminOrderItem::from).toList();
        return new AdminOrderDetail(o.getId(), o.getCreatedAt(), o.getUpdatedAt(), o.getEmail(),
                o.getGuestId() != null, o.getStatus() == null ? null : o.getStatus().name(),
                o.getOriginalTotal(), o.getTotalDiscount(), o.getDeliveryFee(), o.getFinalTotal(),
                o.getDeliveryAddress(), o.getBillingAddress(),o.getSlotId(), o.getPaymentOrderId(),o.getPaymentId(), items,
                AdminOrderAction.availableFor(o.getStatus()));
    }
}
