package com.abdelkhalek.storehub.catalog.inventory.dto;

import com.abdelkhalek.storehub.catalog.inventory.entity.Reservation;
import com.abdelkhalek.storehub.catalog.inventory.enums.ReservationStatus;

import java.time.Instant;
import java.util.UUID;

public record StockReservationResponse(
        UUID id,
        UUID productId,
        UUID orderId,
        int quantity,
        ReservationStatus status,
        Instant createdAt,
        Instant expiresAt,
        Instant resolvedAt
) {

}