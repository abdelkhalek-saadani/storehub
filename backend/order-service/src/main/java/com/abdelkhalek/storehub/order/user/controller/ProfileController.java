package com.abdelkhalek.storehub.order.user.controller;

import com.abdelkhalek.storehub.order.user.dto.UpdateProfileRequest;
import com.abdelkhalek.storehub.order.user.entity.User;
import com.abdelkhalek.storehub.order.user.service.ProfileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.apache.tika.Tika;
import org.springframework.core.io.buffer.DataBufferLimitException;
import org.springframework.core.io.buffer.DataBufferUtils;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.codec.multipart.FilePart;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;

import java.util.Set;

@RestController
@RequestMapping("/api/user/me")
@RequiredArgsConstructor
@Tag(name = "Profile", description = "Edit the authenticated user's profile and photo")
@SecurityRequirement(name = "bearerAuth")
public class ProfileController {

    private static final int MAX_AVATAR_BYTES = 1_000_000;
    private static final Tika TIKA = new Tika();
    private static final Set<String> ALLOWED_TYPES = Set.of("image/jpeg", "image/png", "image/webp");

    private final ProfileService profileService;

    @Operation(summary = "Update the profile fields the user may edit")
    @PutMapping
    Mono<User> update(@Valid @RequestBody UpdateProfileRequest request) {
        return profileService.update(request);
    }

    @Operation(summary = "Upload or replace the profile photo (JPEG, PNG or WebP, up to 1 MB)")
    @PutMapping(value = "avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    Mono<User> uploadAvatar(@RequestPart("image") FilePart image) {
        return readBytes(image).flatMap(bytes -> {
            String type = TIKA.detect(bytes);
            if (!ALLOWED_TYPES.contains(type)) {
                return Mono.error(new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "The photo must be a JPEG, PNG or WebP image"));
            }
            return profileService.setAvatar(bytes, type);
        });
    }

    @Operation(summary = "Remove the profile photo")
    @DeleteMapping("avatar")
    Mono<User> removeAvatar() {
        return profileService.removeAvatar();
    }

    @Operation(summary = "Get the profile photo of the current user")
    @GetMapping("avatar")
    Mono<ResponseEntity<byte[]>> avatar() {
        return profileService.getAvatar()
                .map(a -> ResponseEntity.ok()
                        .contentType(MediaType.parseMediaType(a.getContentType()))
                        .body(a.getData()))
                .defaultIfEmpty(ResponseEntity.notFound().build());
    }

    private Mono<byte[]> readBytes(FilePart part) {
        return DataBufferUtils.join(part.content(), MAX_AVATAR_BYTES + 1)
                .map(buffer -> {
                    try {
                        byte[] bytes = new byte[buffer.readableByteCount()];
                        buffer.read(bytes);
                        return bytes;
                    } finally {
                        DataBufferUtils.release(buffer);
                    }
                })
                .onErrorMap(DataBufferLimitException.class, e -> tooLarge())
                .flatMap(bytes -> bytes.length > MAX_AVATAR_BYTES
                        ? Mono.error(tooLarge())
                        : Mono.just(bytes));
    }

    private static ResponseStatusException tooLarge() {
        return new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "The photo is too large (max 1 MB)");
    }


}