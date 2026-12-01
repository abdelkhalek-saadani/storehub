package com.abdelkhalek.storehub.catalog.slot.dto;

import com.abdelkhalek.storehub.catalog.slot.entity.DeliverySlot;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record SlotOverrideRequest(@NotNull @Min(1) @Max(10_000) Integer maxCapacity,
                                  DeliverySlot.Status status) {}