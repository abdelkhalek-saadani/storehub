package com.abdelkhalek.storehub.catalog.slot.service;


import com.abdelkhalek.storehub.catalog.slot.entity.DeliverySlot;
import com.abdelkhalek.storehub.catalog.slot.entity.SlotReservation;
import com.abdelkhalek.storehub.catalog.slot.repository.DeliverySlotRepository;
import com.abdelkhalek.storehub.catalog.slot.repository.SlotReservationRepository;
import jakarta.persistence.EntityNotFoundException;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SlotAdminService {

    private final DeliverySlotRepository deliverySlotRepository;
    private final SlotReservationRepository reservationRepository;

    @Transactional(readOnly = true)
    public List<DeliverySlot> listSlots(UUID storeId, LocalDate from, LocalDate to) {
        return deliverySlotRepository
                .findByStoreIdAndSlotDateBetweenOrderByStartTimeAsc(storeId, from, to);
    }

    /**
     * Locks the row first, so a concurrent booking (atomic UPDATE) waits for us and a stale
     * bookedCount can never be written back.
     */
    @Transactional
    public DeliverySlot override(UUID storeId, UUID slotId, Integer maxCapacity,
                                 DeliverySlot.Status status) {
        DeliverySlot slot = deliverySlotRepository.findForUpdate(slotId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("Slot not found"));

        if (!slot.getEndTime().isAfter(LocalDateTime.now())) {
            throw new RuntimeException("Past slots can no longer be changed");
        }
        int booked = slot.getBookedCount();

        if (maxCapacity != null) {
            if (maxCapacity < booked) {
                throw new RuntimeException("Capacity cannot be lower than the " + booked + " " +
                        "existing booking" +
                        "(s)");
            }
            slot.setMaxCapacity(maxCapacity);
        }
        if (status != null) {
            if (status == DeliverySlot.Status.CANCELLED && booked > 0) {
                throw new RuntimeException("This slot has bookings. Close it instead of cancelling it");
            }
            slot.setStatus(status);
        }
        // FULL is derived from capacity, keep OPEN/FULL consistent with the numbers
        if (slot.getStatus() == DeliverySlot.Status.OPEN || slot.getStatus() == DeliverySlot.Status.FULL) {
            slot.setStatus(booked >= slot.getMaxCapacity()
                    ? DeliverySlot.Status.FULL : DeliverySlot.Status.OPEN);
        }
        slot.setManualOverride(true);
        return deliverySlotRepository.save(slot);
    }

    @Transactional(readOnly = true)
    public Page<SlotReservation> searchReservations(UUID storeId, SlotReservation.Status status,
                                                    LocalDate from, LocalDate to, Pageable pageable) {
        Specification<SlotReservation> spec = (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            p.add(cb.equal(root.get("storeId"), storeId));
            if (status != null) p.add(cb.equal(root.get("status"), status));
            if (from != null) {
                p.add(cb.greaterThanOrEqualTo(root.get("reservedAt"), from.atStartOfDay()));
            }
            if (to != null) { // inclusive day
                p.add(cb.lessThan(root.get("reservedAt"), to.plusDays(1).atStartOfDay()));
            }
            return cb.and(p.toArray(Predicate[]::new));
        };
        return reservationRepository.findAll(spec, pageable);
    }

    @Transactional(readOnly = true)
    public Map<UUID, DeliverySlot> slotsById(Collection<UUID> ids) {
        return deliverySlotRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(DeliverySlot::getId, Function.identity()));
    }
}