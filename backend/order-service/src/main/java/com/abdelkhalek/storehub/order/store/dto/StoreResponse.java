package com.abdelkhalek.storehub.order.store.dto;

import java.util.UUID;

// for payment service
public record StoreResponse(UUID storeId, UUID ownerId) {
}
