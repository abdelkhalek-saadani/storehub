package com.abdelkhalek.storehub.catalog.inventory.dto;

import com.abdelkhalek.storehub.catalog.inventory.entity.StockMovement;
import com.abdelkhalek.storehub.catalog.inventory.enums.MovementType;

import java.time.Instant;
import java.util.UUID;

public record StockMovementResponse(
        UUID id,
        UUID productId,
        MovementType type,
        int quantityDelta,
        UUID referenceId,
        String note,
        Instant createdAt
) {
    public static StockMovementResponse from(StockMovement m) {
        return new StockMovementResponse(m.getId(), m.getProductId(), m.getType(),
                m.getQuantityDelta(), m.getReferenceId(), m.getNote(), m.getCreatedAt());
    }
}