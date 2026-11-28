package com.abdelkhalek.storehub.catalog.product.repository;


import com.abdelkhalek.storehub.catalog.product.entity.ProductEntity;
import com.abdelkhalek.storehub.catalog.product.entity.ProductWithQty;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

import com.abdelkhalek.storehub.catalog.product.entity.ProductWithQty;

@Repository
public interface ProductRepository extends JpaRepository<ProductEntity, UUID>,
        JpaSpecificationExecutor<ProductEntity> {

    @Query("""
            select new com.abdelkhalek.storehub.catalog.product.entity.ProductWithQty(p, s.quantityAvailable)
            from ProductEntity p
            join StockEntity s ON s.productId = p.id
            where p.storeId = :storeId
            """)
    List<ProductWithQty> findAllWithQty(@Param("storeId") UUID storeId);

    List<ProductEntity> findByStoreIdAndNameContainingIgnoreCase(UUID storeId, String name,
                                                                 Limit limit);

    List<ProductEntity> findByStoreId(UUID storeId, Pageable pageable);

    List<ProductEntity> findByStoreIdAndSaleEventId(UUID storeId,
                                                    UUID saleEventId, Pageable pageable);

    List<ProductEntity> findByStoreIdAndIsBestSellerIsTrue(UUID storeId, Pageable pageable);


    @Query("""
            select distinct p from ProductEntity p
            left join fetch p.discounts d
            where p.storeId = :storeId and p.id in :productIds
            """)
    List<ProductEntity> findByStoreIdAndIdInWithDiscounts(
            @Param("storeId") UUID storeId,
            @Param("productIds") List<UUID> productIds);
}
