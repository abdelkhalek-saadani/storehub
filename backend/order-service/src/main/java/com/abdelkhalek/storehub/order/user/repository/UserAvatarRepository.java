package com.abdelkhalek.storehub.order.user.repository;


import com.abdelkhalek.storehub.order.user.entity.UserAvatar;
import org.springframework.data.r2dbc.repository.Modifying;
import org.springframework.data.r2dbc.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.repository.reactive.ReactiveCrudRepository;
import reactor.core.publisher.Mono;

import java.util.UUID;

public interface UserAvatarRepository extends ReactiveCrudRepository<UserAvatar, UUID> {

    @Modifying
    @Query("""
            INSERT INTO user_avatar (user_id, content_type, data)
            VALUES (:userId, :contentType, :data)
            ON CONFLICT (user_id) DO UPDATE
            SET content_type = EXCLUDED.content_type, data = EXCLUDED.data
            """)
    Mono<Integer> upsert(@Param("userId") UUID userId,
                         @Param("contentType") String contentType,
                         @Param("data") byte[] data);
}