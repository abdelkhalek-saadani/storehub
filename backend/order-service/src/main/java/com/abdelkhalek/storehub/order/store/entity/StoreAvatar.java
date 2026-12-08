package com.abdelkhalek.storehub.order.store.entity;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.relational.core.mapping.Column;
import org.springframework.data.relational.core.mapping.Table;

import java.util.UUID;

@Table("store_avatar")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class StoreAvatar {

    @Id
    @Column("store_id")
    private UUID storeId;

    @Column("content_type")
    private String contentType;

    private byte[] data;
}