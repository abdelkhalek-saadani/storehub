package com.abdelkhalek.storehub.order.store.controller;

import com.abdelkhalek.storehub.order.store.dto.admin.StoreDto;
import com.abdelkhalek.storehub.order.store.dto.StoreResponse;
import com.abdelkhalek.storehub.order.store.dto.admin.UpdateStoreRequest;
import com.abdelkhalek.storehub.order.store.service.StoreOwnerService;
import com.abdelkhalek.storehub.order.store.service.StoreService;
import com.abdelkhalek.storehub.order.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.codec.multipart.FilePart;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Mono;

@RestController
@RequestMapping("api/admin/store")
@RequiredArgsConstructor
public class AdminStoreController {

    private final UserService userService;
    private final StoreOwnerService storeOwnerService;
    private final StoreService service;

    @GetMapping("/me")
    public Mono<StoreDto> get(@AuthenticationPrincipal Jwt jwt) {
        return service.get(jwt.getSubject()).map(StoreDto::from);
    }

    @PutMapping("/me")
    public Mono<StoreDto> update(@AuthenticationPrincipal Jwt jwt,
                                   @Valid @RequestBody UpdateStoreRequest req) {
        return service.update(jwt.getSubject(), req).map(StoreDto::from);
    }

    @PutMapping(path = "/me/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Mono<StoreDto> upload(@AuthenticationPrincipal Jwt jwt,
                                   @RequestPart("file") FilePart file) {
        return service.saveAvatar(jwt.getSubject(), file).map(StoreDto::from);
    }

    @DeleteMapping("/me/avatar")
    public Mono<StoreDto> remove(@AuthenticationPrincipal Jwt jwt) {
        return service.removeAvatar(jwt.getSubject()).map(StoreDto::from);
    }

    /**
     * The store owned by the caller; 403 if they don't own one. Used by the payment service.
     * This is used by payment service to resolve store from connected user
     */
    @GetMapping
    Mono<StoreResponse> get() {
        return Mono.zip(storeOwnerService.currentStoreId(),
                        userService.getCurrentUser())
                .map((tuple) -> new StoreResponse(tuple.getT1(), tuple.getT2().getId()));
    }
}