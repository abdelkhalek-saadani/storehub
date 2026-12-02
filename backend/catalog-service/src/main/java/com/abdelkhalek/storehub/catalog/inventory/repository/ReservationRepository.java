package com.abdelkhalek.storehub.catalog.inventory.repository;


import com.abdelkhalek.storehub.catalog.inventory.entity.Reservation;
import com.abdelkhalek.storehub.catalog.inventory.enums.ReservationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ReservationRepository extends JpaRepository<Reservation, UUID>, JpaSpecificationExecutor<Reservation> {

    Optional<Reservation> findByIdAndStoreId(UUID id, UUID storeId);

    List<Reservation> findAllByIdInAndStatus(List<UUID> reservationIds, ReservationStatus status);

    List<Reservation> findByOrderIdAndStatus(UUID orderId, ReservationStatus status);

    // Used by the scheduled sweep for abandoned reservations.
    List<Reservation> findByStatusAndExpiresAtBefore(ReservationStatus status, Instant cutoff);
}
