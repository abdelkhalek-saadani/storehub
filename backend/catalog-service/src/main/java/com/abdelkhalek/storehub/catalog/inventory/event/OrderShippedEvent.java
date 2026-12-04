package com.abdelkhalek.storehub.catalog.inventory.event;

import java.util.UUID;

public record OrderShippedEvent(UUID orderId) {
}
