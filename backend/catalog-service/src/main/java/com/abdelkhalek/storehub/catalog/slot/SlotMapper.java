package com.abdelkhalek.storehub.catalog.slot;


import com.abdelkhalek.storehub.catalog.pricing.domain.models.Item;
import com.abdelkhalek.storehub.catalog.pricing.dto.PriceItemResponse;
import com.abdelkhalek.storehub.catalog.slot.dto.SlotConfigRequest;
import com.abdelkhalek.storehub.catalog.slot.dto.SlotConfigResponse;
import com.abdelkhalek.storehub.catalog.slot.dto.SlotReservationResponse;
import com.abdelkhalek.storehub.catalog.slot.dto.SlotResponse;
import com.abdelkhalek.storehub.catalog.slot.entity.DeliverySlot;
import com.abdelkhalek.storehub.catalog.slot.entity.SlotConfig;
import com.abdelkhalek.storehub.catalog.slot.entity.SlotReservation;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.util.UUID;


@Mapper(componentModel = "spring")
public interface SlotMapper {

    SlotConfigResponse toResponse(SlotConfig c);

    @Mapping(target = "id", source = "reservation.id")
    @Mapping(target = "slotId", source = "reservation.slotId")
    @Mapping(target = "slotStart", expression = "java(slot == null ? null : slot.getStartTime())")
    @Mapping(target = "slotEnd", expression = "java(slot == null ? null : slot.getEndTime())")
    @Mapping(target = "status", source = "reservation.status")
    @Mapping(target = "orderId", source = "reservation.orderId")
    @Mapping(target = "reservedAt", source = "reservation.reservedAt")
    @Mapping(target = "expiresAt", source = "reservation.expiresAt")
    SlotReservationResponse toResponse(SlotReservation reservation, DeliverySlot slot);

    SlotResponse toResponse(DeliverySlot slot);

    SlotConfig toEntity(UUID storeId, SlotConfigRequest r);

}
