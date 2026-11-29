package com.abdelkhalek.storehub.catalog.inventory.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record UpdateReorderLevelRequest(@Min(0)
                                        @Max(1_000_000)
                                        Integer reorderLevel) {
}