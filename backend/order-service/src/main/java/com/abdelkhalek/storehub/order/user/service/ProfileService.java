package com.abdelkhalek.storehub.order.user.service;


import com.abdelkhalek.storehub.order.user.dto.UpdateProfileRequest;
import com.abdelkhalek.storehub.order.user.entity.User;
import com.abdelkhalek.storehub.order.user.entity.UserAvatar;
import com.abdelkhalek.storehub.order.user.mapper.UserMapper;
import com.abdelkhalek.storehub.order.user.repository.UserAvatarRepository;
import com.abdelkhalek.storehub.order.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import reactor.core.publisher.Mono;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class ProfileService {

    private final UserService userService;
    private final UserRepository userRepository;
    private final UserAvatarRepository avatarRepository;
    private final UserMapper userMapper;

    public Mono<User> update(UpdateProfileRequest req) {
        return userService.getCurrentUser()
                .flatMap(user -> {
                            User userToUpdate = user.toBuilder().build();
                            userMapper.updateUser(req, userToUpdate);
                            return userRepository.save(userToUpdate);
                        }
                );
    }

    @Transactional
    public Mono<User> setAvatar(byte[] data, String contentType) {
        return userService.getCurrentUser()
                .flatMap(user -> avatarRepository.upsert(user.getId(), contentType, data)
                        .then(userRepository.save(
                                user.toBuilder().avatarUpdatedAt(LocalDateTime.now()).build())));
    }

    @Transactional
    public Mono<User> removeAvatar() {
        return userService.getCurrentUser()
                .flatMap(user -> avatarRepository.deleteById(user.getId())
                        .then(userRepository.save(user.toBuilder().avatarUpdatedAt(null).build())));
    }

    public Mono<UserAvatar> getAvatar() {
        return userService.getCurrentUser()
                .flatMap(user -> avatarRepository.findById(user.getId()));
    }

}