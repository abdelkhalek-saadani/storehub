package com.abdelkhalek.storehub.catalog.product;


import com.abdelkhalek.storehub.catalog.pricing.entity.DiscountEntity;
import com.abdelkhalek.storehub.catalog.product.dto.DiscountSummary;
import com.abdelkhalek.storehub.catalog.product.dto.ParentCategoryDTO;
import com.abdelkhalek.storehub.catalog.product.dto.ProductResponse;
import com.abdelkhalek.storehub.catalog.product.dto.SubCategoryDTO;
import com.abdelkhalek.storehub.catalog.product.dto.backoffice.ProductDto;
import com.abdelkhalek.storehub.catalog.product.dto.backoffice.UpdateProduct;
import com.abdelkhalek.storehub.catalog.product.entity.ParentCategory;
import com.abdelkhalek.storehub.catalog.product.entity.ProductEntity;
import com.abdelkhalek.storehub.catalog.product.entity.ProductWithQty;
import com.abdelkhalek.storehub.catalog.product.entity.SubCategory;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.Named;
import org.springframework.beans.factory.annotation.Value;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Mapper(componentModel = "spring")
public abstract class ProductMapper {

    @Value("${storehub.public-base-url}")
    protected String baseUrl;

    @Mapping(target = "id", ignore = true)
    public abstract void updateProduct(UpdateProduct dto, @MappingTarget ProductEntity product);

    @Mapping(source = "product", target = ".")
    @Mapping(source = "product.subCategory", target = "subCategoryName")
    @Mapping(source = "product.subCategory", target = "subCategoryId")
    @Mapping(source = "product.imageUrl", target = "imageUrl", qualifiedByName =
            "fromRelativeImageUrlToFull")
    public abstract ProductDto toDto(ProductWithQty source);

    public String subCategoryName(SubCategory value) {
        return value == null ? null : value.getName();
    }

    public UUID subCategoryId(SubCategory value) {
        return value == null ? null : value.getId();
    }

    public abstract List<ProductDto> toDtos(List<ProductWithQty> source);

    @Mapping(source = "discounts", target = "activeDiscount", qualifiedByName = "activeDiscount")
    @Mapping(source = "subCategory", target = "categoryName", qualifiedByName =
            "subCategoryToCategory")
    public abstract ProductResponse toResponse(ProductEntity entity);

    @Named("fromRelativeImageUrlToFull")
    public String fromRelativeImageUrlToFull(String imageUrl) {
        if (imageUrl == null) return  null;
        else if (imageUrl.startsWith("http")) return  imageUrl;
        else return baseUrl + "/api/images/" + imageUrl;
    }

    public abstract List<ProductResponse> toResponses(List<ProductEntity> entities);

    @Named("subCategoryToCategory")
    public String subCategoryToCategory(SubCategory subCategory) {
        if (subCategory == null) return null;
        return subCategory.getName();
    }

    @Named("activeDiscount")
    public DiscountSummary findActiveDiscount(Set<DiscountEntity> discounts) {
        return discounts.stream()
                .filter(d -> d.isActiveAt(Instant.now()))
                .findFirst()
                .map(this::toSummary)
                .orElse(null);
    }

    public abstract DiscountSummary toSummary(DiscountEntity entity);

    public abstract SubCategoryDTO toSubCategoryDTO(SubCategory subCategory);
    public abstract List<SubCategoryDTO> toSubCategoryDTOs(List<SubCategory> subCategory);



    public abstract ParentCategoryDTO toParentCategoryDTO(ParentCategory parentCategory);
    public abstract List<ParentCategoryDTO> toParentCategoryDTOs(List<ParentCategory> parentCategory);
}
