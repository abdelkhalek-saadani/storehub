package com.abdelkhalek.storehub.order.store.service;


import com.abdelkhalek.storehub.order.store.entity.StoreMembership;
import com.abdelkhalek.storehub.order.store.model.MembershipRole;
import com.abdelkhalek.storehub.order.store.repository.StoreMembershipRepository;
import com.abdelkhalek.storehub.order.user.entity.User;
import com.abdelkhalek.storehub.order.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class StoreOwnerService {

    private final UserRepository userRepository;
    private final StoreMembershipRepository membershipRepository;

    /** The store owned by the logged-in user, or 403 if they don't own one. */
    public Mono<UUID> currentStoreId() {
        return ReactiveSecurityContextHolder.getContext()
                .map(SecurityContext::getAuthentication)
                .cast(JwtAuthenticationToken.class)
                .map(auth -> auth.getToken().getSubject())
                .flatMap(userRepository::findByKeycloakId)
                .map(User::getId)
                .flatMap(userId -> membershipRepository
                        .findByUserIdAndRole(userId, MembershipRole.STORE_OWNER))
                .map(StoreMembership::getStoreId)
                .switchIfEmpty(Mono.error(
                        new ResponseStatusException(HttpStatus.FORBIDDEN, "You don't own a store")));
    }
}