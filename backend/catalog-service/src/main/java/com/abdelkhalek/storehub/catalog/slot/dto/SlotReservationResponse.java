package com.abdelkhalek.storehub.catalog.slot.dto;

import com.abdelkhalek.storehub.catalog.slot.entity.DeliverySlot;
import com.abdelkhalek.storehub.catalog.slot.entity.SlotReservation;
import java.time.LocalDateTime;
import java.util.UUID;

public record SlotReservationResponse(
        UUID id, UUID slotId, LocalDateTime slotStart, LocalDateTime slotEnd,
        SlotReservation.Status status, UUID orderId, LocalDateTime reservedAt,
        LocalDateTime expiresAt) {


}