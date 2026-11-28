package com.abdelkhalek.storehub.catalog.inventory.dto;

import com.abdelkhalek.storehub.catalog.inventory.enums.MovementType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.hibernate.validator.constraints.Length;

import java.time.LocalDate;
import java.util.UUID;

/** quantityDelta is signed: positive adds stock, negative removes it. */
public record AddMovementRequest(
        @NotNull UUID productId,
        @NotNull MovementType type,
        @NotNull Integer quantityDelta,
        LocalDate expiryDate,
        @Length(max = 255) String note
) {}