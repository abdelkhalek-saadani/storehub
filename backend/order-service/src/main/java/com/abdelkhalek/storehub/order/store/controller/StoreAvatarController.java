package com.abdelkhalek.storehub.order.store.controller;


import com.abdelkhalek.storehub.order.store.repository.StoreAvatarRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Mono;

import java.time.Duration;

@RestController
@RequiredArgsConstructor
public class StoreAvatarController {

    private final StoreAvatarRepository repository;

    // Public. Clients add ?v=<avatarUpdatedAt>, so a new photo gets a new URL (caching)
    @GetMapping("/api/stores/by-slug/{slug}/avatar")
    public Mono<ResponseEntity<byte[]>> avatar(@PathVariable String slug) {
        return repository.findBySlug(slug)
                .map(avatar -> ResponseEntity.ok()
                        .contentType(MediaType.IMAGE_JPEG)
                        .cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePublic())
                        .body(avatar.getData()))
                .defaultIfEmpty(ResponseEntity.notFound().build());
    }
}
