package com.abdelkhalek.storehub.order.order.dto.admin;

import com.abdelkhalek.storehub.order.order.models.OrderStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

public record OrderFilter(OrderStatus status, LocalDateTime from, LocalDateTime to,
                          UUID id, String email) {

    /** "to" is an inclusive day. q is an order id if it parses as a UUID, otherwise part of the email. */
    public static OrderFilter of(OrderStatus status, LocalDate from, LocalDate to, String q) {
        UUID id = null;
        String email = null;
        if (q != null && !q.isBlank()) {
            try {
                id = UUID.fromString(q.trim());
            } catch (IllegalArgumentException e) {
                email = q.trim();
            }
        }
        return new OrderFilter(status,
                from == null ? null : from.atStartOfDay(),
                to == null ? null : to.plusDays(1).atStartOfDay(),
                id, email);
    }
}