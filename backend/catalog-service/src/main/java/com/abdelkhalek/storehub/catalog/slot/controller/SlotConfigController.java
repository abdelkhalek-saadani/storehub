package com.abdelkhalek.storehub.catalog.slot.controller;

import com.abdelkhalek.storehub.catalog.slot.SlotMapper;
import com.abdelkhalek.storehub.catalog.slot.dto.SlotConfigRequest;
import com.abdelkhalek.storehub.catalog.slot.dto.SlotConfigResponse;
import com.abdelkhalek.storehub.catalog.slot.service.SlotConfigService;
import com.abdelkhalek.storehub.catalog.store.service.StoreService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/slot-configs")
@RequiredArgsConstructor
@Tag(name = "Slot Configs", description = "Admin management of recurring slot generation rules")
@SecurityRequirement(name = "bearerAuth")
public class SlotConfigController {

    private final SlotConfigService slotConfigService;
    private final StoreService storeService;
    private final SlotMapper slotMapper;

    @Operation(summary = "List the store's slot configs")
    @GetMapping
    public List<SlotConfigResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return slotConfigService.list(storeService.getStoreId(jwt.getSubject())).stream()
                .map(slotMapper::toResponse).toList();
    }

    @Operation(summary = "Create a slot config and generate its upcoming slots")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SlotConfigResponse create(@AuthenticationPrincipal Jwt jwt,
                                     @Valid @RequestBody SlotConfigRequest request) {
        UUID storeId = storeService.getStoreId(jwt.getSubject());
        return slotMapper.toResponse(slotConfigService.create(slotMapper.toEntity(storeId,
                request)));
    }

    @Operation(summary = "Update a slot config",
            description = "Syncs future, unbooked, non-overridden slots. The day of week cannot change.")
    @PutMapping("/{configId}")
    public SlotConfigResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID configId,
                                     @Valid @RequestBody SlotConfigRequest request) {
        UUID storeId = storeService.getStoreId(jwt.getSubject());
        return slotMapper.toResponse(
                slotConfigService.update(configId, storeId, slotMapper.toEntity(storeId, request)));
    }

}