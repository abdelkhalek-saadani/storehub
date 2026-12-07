package com.abdelkhalek.storehub.order.user.mapper;

import com.abdelkhalek.storehub.order.user.dto.UpdateProfileRequest;
import com.abdelkhalek.storehub.order.user.entity.User;
import org.mapstruct.*;

@Mapper(
        componentModel = "spring",
        nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE
)
public interface UserMapper {

    void updateUser(User updates, @MappingTarget User userToUpdate);

    void updateUser(UpdateProfileRequest updates, @MappingTarget User userToUpdate);

    @Condition
    default boolean isNotBlank(String value) {
        return value != null && !value.isBlank();
    }
}
