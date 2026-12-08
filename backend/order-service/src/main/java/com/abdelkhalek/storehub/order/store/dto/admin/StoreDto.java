package com.abdelkhalek.storehub.order.store.dto.admin;

import com.abdelkhalek.storehub.order.store.entity.Store;

import java.time.Instant;
import java.util.UUID;

public record StoreDto(UUID id, String slug, String name, String description, String address, Instant avatarUpdatedAt) {
    public static StoreDto from(Store s) {
        return new StoreDto(s.getId(), s.getSlug(), s.getName(), s.getDescription(), s.getAddress(),
                s.getAvatarUpdatedAt());
    }
}