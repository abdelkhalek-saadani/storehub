package com.abdelkhalek.storehub.order.store.service;

import com.abdelkhalek.storehub.order.store.StoreEventPublisher;
import com.abdelkhalek.storehub.order.store.dto.CreateStoreRequest;
import com.abdelkhalek.storehub.order.store.dto.admin.UpdateStoreRequest;
import com.abdelkhalek.storehub.order.store.entity.Store;
import com.abdelkhalek.storehub.order.store.entity.StoreMembership;
import com.abdelkhalek.storehub.order.store.model.MembershipRole;
import com.abdelkhalek.storehub.order.store.repository.StoreAvatarRepository;
import com.abdelkhalek.storehub.order.store.repository.StoreMembershipRepository;
import com.abdelkhalek.storehub.order.store.repository.StoreRepository;
import com.abdelkhalek.storehub.order.user.entity.User;
import com.abdelkhalek.storehub.order.user.repository.UserRepository;
import com.abdelkhalek.storehub.order.user.service.KeycloakAdminService;
import com.github.slugify.Slugify;
import lombok.RequiredArgsConstructor;
import org.apache.tika.Tika;
import org.springframework.core.io.buffer.DataBufferLimitException;
import org.springframework.core.io.buffer.DataBufferUtils;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.codec.multipart.FilePart;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;

import java.time.Instant;
import java.util.NoSuchElementException;

import static com.abdelkhalek.storehub.order.user.controller.ProfileController.ALLOWED_TYPES;

@Service
@RequiredArgsConstructor
public class StoreService {

    private final StoreRepository storeRepository;
    private final StoreMembershipRepository membershipRepository;
    private final KeycloakAdminService keycloakAdminService;
    private final StoreEventPublisher storeEventPublisher;
    private static final Tika TIKA = new Tika();


    private static final int MAX_AVATAR_BYTES = 1024 * 1024;

    private final UserRepository userRepository;
    private final StoreAvatarRepository avatarRepository;

    public Mono<Store> get(String keycloakId) {
        return userRepository.findByKeycloakId(keycloakId)
                .flatMap(user -> membershipRepository
                        .findByUserIdAndRole(user.getId(), MembershipRole.STORE_OWNER))
                .flatMap(membership -> storeRepository.findById(membership.getStoreId()))
                .switchIfEmpty(Mono.error(
                        new NoSuchElementException("Store not found for user with keycloakId: " + keycloakId)));
    }

    // The slug is deliberately left untouched, so storefront links keep working
    public Mono<Store> update(String keycloakId, UpdateStoreRequest req) {
        return get(keycloakId)
                .map(store -> store
                        .withName(req.name().trim())
                        .withDescription(clean(req.description()))
                        .withAddress(clean(req.address())))
                .flatMap(storeRepository::save);
    }

    @Transactional
    public Mono<Store> saveAvatar(String keycloakId, FilePart file) {
        return get(keycloakId).flatMap(store -> readJpeg(file)
                .flatMap(bytes -> {
                    String type = TIKA.detect(bytes);
                    return avatarRepository.upsert(store.getId(),type, bytes);})
                .then(Mono.defer(() -> storeRepository.save(store.withAvatarUpdatedAt(Instant.now())))));
    }

    @Transactional
    public Mono<Store> removeAvatar(String keycloakId) {
        return get(keycloakId)
                .flatMap(store -> avatarRepository.deleteById(store.getId())
                .then(Mono.defer(() -> storeRepository.save(store.withAvatarUpdatedAt(null)))));
    }

    private Mono<byte[]> readJpeg(FilePart file) {
        return DataBufferUtils.join(file.content(), MAX_AVATAR_BYTES)
                .map(buffer -> {
                    byte[] bytes = new byte[buffer.readableByteCount()];
                    buffer.read(bytes);
                    DataBufferUtils.release(buffer);
                    return bytes;
                })
                .onErrorMap(DataBufferLimitException.class, e ->
                        new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Image is too large"))
                .filter(b -> ALLOWED_TYPES.contains(TIKA.detect(b)))
                .switchIfEmpty(Mono.error(new ResponseStatusException(
                        HttpStatus.UNSUPPORTED_MEDIA_TYPE, "A JPEG image is required")));
    }

    private static String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    public Mono<ResponseEntity<Store>> createStoreForUser(CreateStoreRequest req, User user,
                                                     String keycloakId) {
        Store s = new Store();
        s.setName(req.getName());
        s.setDescription(req.getDescription());
        s.setAddress(req.getAddress());

        return generateUniqueSlug(s.getName()).map(s::withSlug)
                .flatMap(storeRepository::save)
                .flatMap(savedStore ->
                        membershipRepository.save(new StoreMembership(user.getId(), savedStore.getId(), MembershipRole.STORE_OWNER))
                                .then(keycloakAdminService.addRealmRole(keycloakId, MembershipRole.STORE_OWNER.name()))
                                .then(storeEventPublisher.storeCreated(user,savedStore))
                                .thenReturn(ResponseEntity.status(HttpStatus.CREATED)
                                        .body(savedStore))
                                .onErrorResume(err -> rollback(savedStore, user, keycloakId, err))
                );
    }

    private Mono<String> generateUniqueSlug(String name) {
        Slugify slugify = Slugify.builder().build();
        String base = slugify.slugify(name);

        return checkSlug(base, base, 1);
    }

    private Mono<String> checkSlug(String base, String candidate, int suffix) {
        return storeRepository.existsBySlug(candidate)
                .flatMap(exists -> {
                    if (!exists) {
                        return Mono.just(candidate);
                    }
                    String next = base + "-" + (suffix + 1);
                    return checkSlug(base, next, suffix + 1);
                });
    }

    private Mono<ResponseEntity<Store>> rollback(Store savedStore, User user, String keycloakId, Throwable err) {
        // Best-effort cleanup: remove DB rows + revoke role if anything failed mid-chain.
        return membershipRepository.deleteAll(
                        membershipRepository.findByUserIdAndRole(user.getId(), MembershipRole.STORE_OWNER))
                .then(storeRepository.delete(savedStore))
                .then(keycloakAdminService.removeRealmRole(keycloakId, MembershipRole.STORE_OWNER.name()))
                .then(Mono.error(new ResponseStatusException(
                        HttpStatus.INTERNAL_SERVER_ERROR, "Store creation failed, please retry")));
    }

}
