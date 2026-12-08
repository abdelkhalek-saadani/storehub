package com.abdelkhalek.storehub.order.store.repository;


import com.abdelkhalek.storehub.order.store.entity.StoreAvatar;
import org.springframework.data.r2dbc.repository.Modifying;
import org.springframework.data.r2dbc.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.repository.reactive.ReactiveCrudRepository;
import org.springframework.stereotype.Repository;
import reactor.core.publisher.Mono;

import java.util.UUID;

@Repository

public interface StoreAvatarRepository extends ReactiveCrudRepository<StoreAvatar, UUID> {


    @Modifying
    @Query("""
            INSERT INTO store_avatar (store_id, content_type, data)
            VALUES (:storeId, :contentType, :data)
            ON CONFLICT (store_id) DO UPDATE
            SET content_type = EXCLUDED.content_type, data = EXCLUDED.data
            """)
    Mono<Integer> upsert(@Param("storeId") UUID storeId,
                         @Param("contentType") String contentType,
                         @Param("data") byte[] data);

    @Query("""
            SELECT * FROM store_avatar a
            JOIN stores s ON s.id = a.store_id
            WHERE s.slug = :slug
            """)
    Mono<StoreAvatar> findBySlug(@Param("slug") String slug);
}
