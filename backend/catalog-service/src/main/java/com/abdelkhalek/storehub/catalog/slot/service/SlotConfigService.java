package com.abdelkhalek.storehub.catalog.slot.service;

import com.abdelkhalek.storehub.catalog.slot.dto.SlotConfigRequest;
import com.abdelkhalek.storehub.catalog.slot.entity.DeliverySlot;
import com.abdelkhalek.storehub.catalog.slot.entity.SlotConfig;
import com.abdelkhalek.storehub.catalog.slot.exception.ScheduleOverlapException;
import com.abdelkhalek.storehub.catalog.slot.repository.DeliverySlotRepository;
import com.abdelkhalek.storehub.catalog.slot.repository.SlotConfigRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class SlotConfigService {

    private final SlotConfigRepository slotConfigRepository;
    private final DeliverySlotRepository deliverySlotRepository;
    private final SlotGenerationService slotGenerationService;

    @Transactional(readOnly = true)
    public List<SlotConfig> list(UUID storeId) {
        return slotConfigRepository.findByStoreId(storeId);
    }

    @Transactional
    public SlotConfig create(SlotConfig config) {
        validate(config);
        assertNoOverlap(config);
        SlotConfig slotConfig = slotConfigRepository.save(config);
        if (slotConfig.isActive()) {
            slotGenerationService.generateForConfigAcrossWindow(slotConfig);
        }
        return slotConfig;
    }

    /** Two active schedules on the same day must not cover the same hours. */
    private void assertNoOverlap(SlotConfig c) {
        if (!c.isActive()) return;
        boolean overlaps = slotConfigRepository
                .findByStoreIdAndActiveTrueAndDayOfWeek(c.getStoreId(), c.getDayOfWeek()).stream()
                .filter(o -> !o.getId().equals(c.getId()))
                .anyMatch(o -> o.getStartTime().isBefore(c.getEndTime())
                        && o.getEndTime().isAfter(c.getStartTime()));
        if (overlaps) {
            throw new ScheduleOverlapException("This overlaps another active schedule on the same day");
        }
    }

    /**
     * Updates the rule AND propagates the change to already-generated future
     * slots - but only the ones it's safe to touch:
     * - not manually overridden by the owner
     * - not yet booked (bookedCount == 0)
     * Booked or manually-edited slots are left exactly as they are.
     * <p>
     * Done synchronously in the same transaction: the rolling window is small
     * (days, not years) so this is a handful to a few hundred rows - no need
     * for an async job at this scale.
     * TODO: add retry logic (see StockService)
     */
    @Transactional
    public SlotConfig update(UUID configId, UUID storeId, SlotConfig updated) {
        validate(updated);

        SlotConfig existing = slotConfigRepository.findByIdAndStoreId(configId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("Slot config not found: " + configId));

        if (!existing.getDayOfWeek().equals(updated.getDayOfWeek())) {
            throw new IllegalArgumentException("The day of the week cannot be changed. Create a " +
                    "new schedule instead.");
        }

        existing.setStartTime(updated.getStartTime());
        existing.setEndTime(updated.getEndTime());
        existing.setSlotDurationMin(updated.getSlotDurationMin());
        existing.setMaxCapacity(updated.getMaxCapacity());
        existing.setCutoffMinutes(updated.getCutoffMinutes());
        existing.setExtraFee(updated.getExtraFee());
        existing.setActive(updated.isActive());
        assertNoOverlap(existing);
        slotConfigRepository.save(existing);

        syncFutureSlots(existing);
        return existing;
    }

    private static void validate(SlotConfig c) {
        if (!c.getStartTime().isBefore(c.getEndTime())) {
            throw new IllegalArgumentException("The end time must be after the start time");
        }
        if (c.getSlotDurationMin() > Duration.between(c.getStartTime(), c.getEndTime()).toMinutes()) {
            throw new IllegalArgumentException("The slot duration is longer than the time window");
        }
    }

    /**
     * Sync future slots by first deleting the safe to delete slots (not overriden by owner and
     * not booked) and then creating the concrete slot for the config. It has two steps and start
     * by deleting the safe to delete slot because {@code generateForConfigAcrossWindow} doesn't
     * touch existing slot, meaning if the config want to create a concrete slot for Sunday 5
     * July 10:00 and there is already a slot with that characteristics, It ignores it silently and
     * pass to next slot (e.g creating Sunday, 5 July 10:30)
     * @param config
     */
    private void syncFutureSlots(SlotConfig config) {
        List<DeliverySlot> safeToUpdate = deliverySlotRepository
                .findBySlotConfigIdAndStoreIdAndSlotDateGreaterThanEqualAndManualOverrideFalseAndBookedCount(
                        config.getId(), config.getStoreId(), LocalDate.now(), 0);

        deliverySlotRepository.deleteAll(safeToUpdate);

        int generatedSlotsCount = config.isActive()
                ? slotGenerationService.generateForConfigAcrossWindow(config)
                : 0;

        log.info("Deleted {} slot(s) out of sync for config {} and added {} slot(s) after update",
                safeToUpdate.size(),
                config.getId(),
                generatedSlotsCount);
    }

}
