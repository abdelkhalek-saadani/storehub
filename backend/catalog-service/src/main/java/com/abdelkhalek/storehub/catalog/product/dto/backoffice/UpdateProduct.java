package com.abdelkhalek.storehub.catalog.product.dto.backoffice;

import java.math.BigDecimal;
import java.util.UUID;

public record UpdateProduct(
        String name,
        UUID subCategoryId,
        String imageUrl,
        String description,
        BigDecimal unitPrice,
        boolean isBestSeller
) {
}
