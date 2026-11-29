package com.abdelkhalek.storehub.catalog.inventory.dto;

import com.abdelkhalek.storehub.catalog.inventory.entity.StockEntity;

import java.time.LocalDate;
import java.util.UUID;

public record StockResponse(
        UUID productId,
        int quantityOnHand,
        int quantityReserved,
        int quantityAvailable,
        int reorderLevel,
        LocalDate expiryDate
) {
    public static StockResponse from(StockEntity e) {
        return new StockResponse(e.getProductId(), e.getQuantityOnHand(),
                e.getQuantityReserved(), e.getQuantityAvailable(),e.getReorderLevel(),
                e.getExpiryDate());
    }
}