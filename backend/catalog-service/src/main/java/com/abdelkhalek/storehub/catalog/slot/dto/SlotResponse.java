package com.abdelkhalek.storehub.catalog.slot.dto;

import com.abdelkhalek.storehub.catalog.slot.entity.DeliverySlot;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

public record SlotResponse(
        UUID id, UUID slotConfigId, LocalDate slotDate, LocalDateTime startTime,
        LocalDateTime endTime, int maxCapacity, int bookedCount, DeliverySlot.Status status,
        boolean manualOverride) {
}