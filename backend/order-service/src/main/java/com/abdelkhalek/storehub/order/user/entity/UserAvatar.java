package com.abdelkhalek.storehub.order.user.entity;


import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.relational.core.mapping.Column;
import org.springframework.data.relational.core.mapping.Table;

import java.util.UUID;

@Table("user_avatar")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class UserAvatar {

    @Id
    @Column("user_id")
    private UUID userId;

    @Column("content_type")
    private String contentType;

    private byte[] data;
}
