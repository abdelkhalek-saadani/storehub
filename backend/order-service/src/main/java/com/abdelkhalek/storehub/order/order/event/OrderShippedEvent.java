package com.abdelkhalek.storehub.order.order.event;

import java.util.UUID;

public record OrderShippedEvent(UUID orderId) {
}
