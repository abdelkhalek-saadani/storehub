package com.abdelkhalek.storehub.catalog.product.service;

import com.abdelkhalek.storehub.catalog.inventory.entity.StockEntity;
import com.abdelkhalek.storehub.catalog.inventory.repository.StockRepository;
import com.abdelkhalek.storehub.catalog.product.ProductMapper;
import com.abdelkhalek.storehub.catalog.product.dto.CreateProductDto;
import com.abdelkhalek.storehub.catalog.product.dto.ProductResponse;
import com.abdelkhalek.storehub.catalog.product.dto.backoffice.ProductDto;
import com.abdelkhalek.storehub.catalog.product.dto.backoffice.UpdateProduct;
import com.abdelkhalek.storehub.catalog.product.entity.ProductEntity;
import com.abdelkhalek.storehub.catalog.product.entity.SubCategory;
import com.abdelkhalek.storehub.catalog.product.repository.ProductRepository;
import com.abdelkhalek.storehub.catalog.product.repository.SubCategoryRepository;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository productRepository;
    private final ProductMapper productMapper;
    private final StockRepository stockRepository;
    private final SubCategoryRepository subCategoryRepository;
    private final FileStorageService fileStorage;


    public void update(UUID productId, UpdateProduct update, MultipartFile image) {
        ProductEntity p = productRepository.findById(productId).orElse(null);
        if (p == null) {
            throw new NoSuchElementException("Product with id " + productId + " not found");
        }
        if (update.subCategoryId() != null) {
            SubCategory sc =
                    subCategoryRepository.findById(update.subCategoryId())
                            .orElseThrow(() -> new NoSuchElementException(
                                    "SubCategory with id " + update.subCategoryId() + " not found"));
            p.setSubCategory(sc);
        }
        productMapper.updateProduct(update, p);

        String oldImage = p.getImageUrl();
        String newImage = null;

        if (image != null && !image.isEmpty()) {
            newImage = fileStorage.save(image);  // save image first
            p.setImageUrl(newImage);
        }

        try {
            productRepository.saveAndFlush(p);
        } catch (RuntimeException e) {
            if (newImage != null) fileStorage.delete(newImage);  // rollback file on DB failure
            throw e;
        }

        // only delete the old file once the DB update succeeded
        if (newImage != null && oldImage != null) {
            fileStorage.delete(oldImage);
        }

        productRepository.save(p);

    }

    public List<ProductResponse> getProducts(UUID storeId, Integer count) {
        List<ProductEntity> products = productRepository.findByStoreId(storeId, PageRequest.of(0, count));
        return productMapper.toResponses(products);
    }

    public List<ProductResponse> getBestSellerProducts(UUID storeSlug, Integer count) {
        List<ProductEntity> products = productRepository
                .findByStoreIdAndIsBestSellerIsTrue(storeSlug, PageRequest.of(0, count));
        return productMapper.toResponses(products);
    }

    @Transactional
    public CreateProductDto create(UUID storeId, CreateProductDto create, MultipartFile image) {

        ProductEntity productEntity =
                ProductEntity.builder()
                        .storeId(storeId)
                        .name(create.name())
                        .unitPrice(create.unitPrice())
                        // For compatibility with seed script, where imageUrl is provided directly
                        // instead of image upload
                        .imageUrl(create.imageUrl())
                        .isBestSeller(create.isBestSeller())
                        .build();
        if (create.categoryId() != null) {
            SubCategory sc = subCategoryRepository.findById(create.categoryId()).orElseThrow();
            productEntity.setSubCategory(sc);
        }

        String oldImage = productEntity.getImageUrl();
        String newImage = null;

        if (image != null && !image.isEmpty()) {
            newImage = fileStorage.save(image);  // save image first
            productEntity.setImageUrl(newImage);
        }

        try {
            productRepository.saveAndFlush(productEntity);
        } catch (RuntimeException e) {
            if (newImage != null) fileStorage.delete(newImage);  // rollback file on DB failure
            throw e;
        }

        // only delete the old file once the DB update succeeded
        if (newImage != null && oldImage != null) {
            fileStorage.delete(oldImage);
        }

        productEntity = productRepository.save(productEntity);

        StockEntity stockEntity =
                StockEntity.builder()
                        .productId(productEntity.getId())
                        .storeId(storeId)
                        .quantityOnHand(create.initialQty())
                        .quantityAvailable(create.initialQty())
                        .quantityReserved(0)
                        .build();
        stockRepository.save(stockEntity);

        return new CreateProductDto(
                productEntity.getName(),
                productEntity.getUnitPrice(),
                stockEntity.getQuantityOnHand(),
                productEntity.getImageUrl(),
                productEntity.getIsBestSeller(),
                create.categoryId());
    }


}
