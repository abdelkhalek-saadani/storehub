package com.abdelkhalek.storehub.catalog.pricing.dto;

import com.abdelkhalek.storehub.catalog.pricing.domain.models.discountrule.DiscountRule;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;

/** The rule JSON must carry its "ruleType" discriminator, e.g. {"ruleType":"PERCENTAGE_OFF","percent":20}. */
public record DiscountRequest(
        @NotNull String name,
        @NotNull DiscountRule rule,
        @NotNull Instant startsAt,
        @NotNull Instant endsAt,
        @NotEmpty(message = "Select at least one product") Set<UUID> productIds
) {}