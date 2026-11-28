package com.abdelkhalek.storehub.catalog.product.dto.backoffice;

import java.math.BigDecimal;
import java.util.UUID;

public record ProductDto (
        UUID id,
        String name,
        String sku,
        String subCategoryName,
        UUID subCategoryId,
        String imageUrl,
        String description,
        BigDecimal unitPrice,
        Integer quantity,       // available quantity
        boolean isBestSeller
) {

}
