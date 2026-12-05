package com.abdelkhalek.storehub.order.store.controller;

import com.abdelkhalek.storehub.order.store.service.StoreOwnerService;
import com.abdelkhalek.storehub.order.user.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

import java.util.UUID;

@RestController
@RequestMapping("api/admin/store")
@RequiredArgsConstructor
public class AdminStoreController {

    private final UserService userService;

    public record StoreResponse(UUID storeId, UUID ownerId) {
    }

    private final StoreOwnerService storeOwnerService;

    /**
     * The store owned by the caller; 403 if they don't own one. Used by the payment service.
     */
    @GetMapping
    Mono<StoreResponse> get() {
        return Mono.zip(storeOwnerService.currentStoreId(),
                        userService.getCurrentUser())
                .map((tuple) -> new StoreResponse(tuple.getT1(), tuple.getT2().getId()));

    }
}