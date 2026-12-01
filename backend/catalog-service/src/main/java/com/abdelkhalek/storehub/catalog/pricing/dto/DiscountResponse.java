package com.abdelkhalek.storehub.catalog.pricing.dto;

import com.abdelkhalek.storehub.catalog.pricing.domain.models.DiscountType;
import com.abdelkhalek.storehub.catalog.pricing.domain.models.discountrule.DiscountRule;
import com.abdelkhalek.storehub.catalog.pricing.entity.DiscountEntity;
import com.abdelkhalek.storehub.catalog.product.entity.ProductEntity;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record DiscountResponse(
        UUID id,
        String name,
        DiscountType type,
        DiscountRule rule,
        Instant startsAt,
        Instant endsAt,
        List<UUID> productIds
) {
    public static DiscountResponse from(DiscountEntity d) {
        return new DiscountResponse(d.getId(),d.getName(), d.getType(), d.getRule(),
                d.getStartsAt(),
                d.getEndsAt(), d.getProducts().stream().map(ProductEntity::getId).toList());
    }
}