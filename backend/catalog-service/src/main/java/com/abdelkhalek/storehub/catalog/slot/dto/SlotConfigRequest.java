package com.abdelkhalek.storehub.catalog.slot.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalTime;

public record SlotConfigRequest(
        @NotNull @Min(0) @Max(6) Integer dayOfWeek,          // 0 = Sunday ... 6 = Saturday
        @NotNull LocalTime startTime,
        @NotNull LocalTime endTime,
        @NotNull @Min(5) @Max(1440) Integer slotDurationMin,
        @NotNull @Min(1) @Max(10_000) Integer maxCapacity,
        @NotNull @Min(0) @Max(1440) Integer cutoffMinutes,
        @DecimalMin("0.00") @Digits(integer = 6, fraction = 2) BigDecimal extraFee,
        Boolean active
) {}