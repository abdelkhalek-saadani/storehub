package com.abdelkhalek.storehub.catalog.slot.dto;

import com.abdelkhalek.storehub.catalog.slot.entity.SlotConfig;
import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.UUID;

public record SlotConfigResponse(
        UUID id, int dayOfWeek, LocalTime startTime, LocalTime endTime, int slotDurationMin,
        int maxCapacity, int cutoffMinutes, BigDecimal extraFee, boolean active) {


}